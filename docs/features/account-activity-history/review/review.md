# Revisão: atividade da conta visível para a própria pessoa

Rodada autônoma do `/cycle`. O escopo é a lista de arquivos do `develop/handoff.md`. O working tree também
carrega `organization-event-notifications`, `undo-delete`, `unsaved-changes-guard` e a auditoria de `specs/`,
que ficaram fora desta revisão. Conferi os arquivos compartilhados (`queryKeys.ts`, `pagination.ts`,
`account.ts` do SDK e do i18n, `AccountSecurityForm.tsx` e os dois testes dele, `paginationQuery.test.ts`,
`auditEventRepository.test.ts`): o diff de cada um tem só hunks desta feature. `packages/sdk/src/actions/account/action.ts`
e `packages/sdk/src/types/account/account.ts` também. Os outros arquivos do SDK modificados (`entity`,
`notification`) são de outras features e não entram no plano.

## Branch

- Atual: `guilhermebittelbrunn/claude-cycle-sequential-specs`. O regex do padrão a reprova (`INVALIDA`): o
  prefixo é o nome do usuário e não existe `type`.
- Por instrução da rodada, não criei nem troquei branch.
- Nome proposto: `feat/account-activity-history`. Passa no regex. Sem `project` porque a feature toca `sdk`,
  `api`, `app` e `internationalization`. Base: a branch atual, que é onde o código está. Quem cria é o `/review`
  quando o usuário aprovar.
- Índice vazio no momento da revisão (`git diff --cached --stat` sem saída).

## Achados

| severidade | arquivo:linha | problema | ação |
|------------|---------------|----------|------|
| 🟢 | `apps/app/.../account/(components)/AccountActivityPanel.tsx:57` | coluna de data sem `tabular-nums`; `docs/DESIGN.md` pede números comparáveis alinhados, e a coluna é lida de cima para baixo | corrigido |
| 🟢 | `apps/app/.../account/(components)/AccountActivityPanel.tsx:70` | se o "carregar mais" falhar (cursor recusado, 503), o `LoadErrorState` substitui a tabela e as linhas já carregadas somem até o "tentar de novo", que refaz todas as páginas | registrado; o mesmo padrão de `error` único existe nas outras listas do app, e mudar aqui criaria um caso à parte |
| 🟢 | `useAccountSessionMutations` (fora do diff) | revogar uma sessão na mesma aba não atualiza a lista de atividade; o novo evento só aparece com o botão de atualizar da tabela ou recarregando a página | registrado; o plano tirou essa invalidação do corte de propósito |
| ✅ | `apps/api/app/(routes)/account/activity/route.ts:36` | escopo vem de `ctx.subjectProfile.id`; a rota não lê `userId` de query nem de body | conforme |
| ✅ | `apps/api/(shared)/lib/account-activity.ts:26-35` | projeção com `id` (sha256 truncado em 32 hex), `action`, `actorRole`, `createdAt`; `actorUid`, `actorLabel`, `targetLabel`, `requestId`, `onBehalfOfUserId`, `involvedUserIds` e o id `imp_…` ficam fora | conforme |
| ✅ | `apps/api/(shared)/lib/account-activity.ts:37-80` | cursor `{v, at, ref}` em base64url; `ref` validado por `^[0-9a-f]{32}$`, `at` por `Date`, versão fixa; JSON inválido devolve `null` e a rota responde 400 | conforme |
| ✅ | `apps/api/(shared)/repositories/audit-event.repository.ts:257-278` | a âncora é resolvida só entre eventos com `involvedUserIds array-contains` do próprio usuário, então um cursor forjado não sonda documento de outra pessoa | conforme |
| ✅ | `apps/api/(shared)/repositories/audit-event.repository.ts:268` | colisão de `createdAt` no mesmo milissegundo: a consulta `==` devolve todos os eventos daquele instante e o `ref` escolhe o documento exato; o `paginate` (`base.repository.ts:104-118`) ordena por `createdAt desc, __name__ desc` e faz `startAfter` no snapshot. Nenhum item é pulado nem repetido por empate | conforme |
| ✅ | `apps/api/(shared)/validation/pagination.schema.ts` | `parseListParams` mantém schema, clamp e precedência de erro; `parseListQuery` só decodifica o cursor depois. Para `entities`, `notifications` e `audit-events` o comportamento é o mesmo | conforme |
| ✅ | `packages/internationalization/.../account.ts` | `actions` é `Record<AuditAction, string>` (o typecheck cobra as 30 ações); `byOthers` cobre todas as ações que hoje podem ter outro autor gravado: `impersonation.session`, `user.create`, `user.update`, `organization.member.remove`, `organization.ownership.transfer` (conferido nos `recordAuditEvent` das rotas) | conforme |

Nenhum achado 🔴 ou 🟡.

### Personificação

O admin personificando vê a trilha do personificado, como já vê `/account/sessions`. A projeção é a mesma, sem
rótulo de ninguém, e a própria leitura grava a janela `impersonation.session` no guard
(`common-panel.ts:168-177`), então o acesso fica registrado e aparece na lista do titular. A exportação recusa
a personificação (`account/export/route.ts:12`) porque gera o dossiê inteiro num arquivo; uma lista paginada
de ação e data é leitura de suporte. Mantive a decisão do plano.

O admin sem personificação recebe 403 (`requireCommonPanelApi`). A spec falava em "guard da própria conta"
(`requireOwnAccountApi`); o plano escolheu `requireCommonPanelApi`, e a aba de conta do admin usa
`passwordOnly`, que não monta o bloco. Divergência da spec registrada, sem efeito para o titular comum.

### Documentação

- `docs/ROPA.md` §7: "o titular lê só os eventos em que aparece", "ação, data e papel", "sem rótulo, uid nem id
  de documento de terceiros". Bate com `toAccountActivityItem` e com o filtro `involvedUserIds`.
- `docs/PRE-PRODUCTION.md` §1.2: a consulta da primeira página usa `array-contains` + `orderBy createdAt desc`
  (índice composto declarado); sem ele o repositório lança o erro de índice, a rota devolve 503
  `PAGINATION_INDEX_MISSING` e o painel troca a tabela por `LoadErrorState` com a mensagem de `apiErrors`.
  "O resto da aba Segurança segue funcionando" confere: o painel é um bloco independente no fim do
  `AccountSecurityForm`. A frase sobre a mensagem nos três idiomas não foi remedida aqui; a chave já existia.

## Correções aplicadas

- `AccountActivityPanel.tsx:57`: `tabular-nums` na coluna de data.

## Raio de impacto

- `AccountActivityItemDTO` e `apiClient.account.listActivity`: adição; o único consumidor é
  `useListAccountActivity`.
- `parseListParams`: `parseListQuery` passa a chamá-lo. Consumidores de `parseListQuery`: rotas de
  `entities`, `notifications` e `audit-events`. Lógica idêntica por leitura.
- `AuditEventRepository.listPageForInvolvedUser`: novo, usado só pela rota nova.
- `AccountSecurityForm`: ganha o painel no ramo `!passwordOnly`; a conta do admin não muda.

## Verificar no `/test`

1. Personificação sem vazamento: admin personifica a conta de QA, abre Segurança; no DevTools, a resposta de
   `/account/activity` não pode conter e-mail, uid ou `imp_`, nem no `nextCursor` decodificado com `atob`
   (substituindo `-`/`_` por `+`/`/`). É a afirmação que sustenta a feature.
2. "Carregar mais" contra o emulador, com mais de 20 eventos: a segunda página começa logo depois da última
   linha da primeira. A consulta `involvedUserIds array-contains` + `createdAt ==` só rodou contra o fake do
   repositório; confirmar que o Firestore a serve (merge de índices de campo único ou o composto) e que a
   igualdade de `Date` casa com o `Timestamp` gravado.
3. Cursor adulterado (trocar um caractere do `ref`): 400 `PAGINATION_CURSOR_INVALID` e o painel em estado de
   erro com "tentar de novo".
4. `?userId=<outro>` com a sessão de QA: devolve a lista do próprio usuário.
5. Evento novo no topo depois de revogar uma sessão em outra aba e recarregar.
6. Admin em `/admin/account?tab=security`: bloco ausente.
7. `LoadErrorState` dentro do `SettingsSection` em light e dark; frase longa e data `whitespace-nowrap` em
   375 px nos 3 idiomas.
8. 503 real sem índice: 🔒 não observável no emulador.
9. Remedição da rodada 2: em 375×812, `/pt-br/account?tab=security`, `/en/…` e `/es/…`, o wrapper
   `overflow-x-auto` do bloco "Atividade da conta" tem `scrollWidth <= clientWidth` e a hora aparece sem
   rolar, na linha de baixo da data. No desktop (1280 px) a célula continua numa linha só, com o mesmo texto
   de antes (`30 de nov. de 2026, 02:57`). Conferir também que `accountActivityPanel.test.tsx` segue verde,
   porque o texto da célula agora vem de dois `span`.

## Lacunas de teste

- Sem teste de emulador para `listPageForInvolvedUser`: continua aberta. Coberta em parte pelo item 2 acima.
- Sem teste da página admin montada provando a ausência do bloco: continua aberta (item 6 acima).
- Nenhuma lacuna nova.

## Decisões em aberto

Nenhuma bloqueante. Para o usuário:

- Criar `feat/account-activity-history` a partir da branch atual antes dos commits (recomendado), já que a
  branch atual não passa no padrão.
- Invalidar `queryKeys.account.activity()` nas mutações da aba Segurança fica para depois, como o plano
  decidiu.

## Rodada 2

O `/test` (rodada 1 de 2) encontrou um defeito 🟡: em 375×812, no bloco "Atividade da conta", o wrapper
`overflow-x-auto` da tabela media `scrollWidth` 344 contra `clientWidth` 303 em pt-br (321/303 em en), e a
hora só aparecia rolando a tabela de lado. A causa estava no próprio painel: a célula de data tinha
`whitespace-nowrap` na string inteira (`30 de nov. de 2026, 02:57`), e o `Table` ainda soma `px-4` por célula
e cabeçalho com `whitespace-nowrap` (`packages/design-system/components/ui/table.tsx:354`).

Decisão: corrigir só em `AccountActivityPanel.tsx`. A função local `splitDateAndTime` corta a string formatada
no último `", "` e renderiza data e hora em dois `span` com `whitespace-nowrap`, separados por um espaço. Numa
coluna estreita a hora desce para a linha de baixo; com espaço, o texto fica igual ao de antes, com a vírgula.
Se o formato do Intl não tiver `", "`, a string sai inteira, como antes. O formato `dateStyle: "medium"` +
`timeStyle: "short"` põe `", "` antes da hora nos três idiomas.

Alternativas descartadas:

- `sm:whitespace-nowrap` na data, como o QA sugeriu: elimina a rolagem, mas deixa o navegador quebrar a data
  em qualquer espaço (`30 de` / `nov. de 2026,` / `02:57`).
- Formato mais curto só no mobile: exigiria um formatador novo ao lado do `useFormatDisplayDateTime`
  compartilhado e faria a data mudar de forma conforme a largura.
- Mexer no `Table` compartilhado: fora do corte. "Sessões ativas" tem a mesma rolagem (332/303 medido pelo
  QA) sem nenhum `whitespace-nowrap` na célula. Ali a causa é o `Table`: três colunas, `px-4` em cada uma e o
  cabeçalho sem quebra (`table.tsx:343` para o wrapper, `table.tsx:354` para o `th`). Fica como achado de
  backlog para o design system, com o `AccountSessionsPanel` como caso de repro.

Gates da rodada 2: `pnpm check` com 1333 arquivos, sem erro; `pnpm turbo run typecheck --filter=app` com
sucesso. A medida em 375 px fica para a remedição (item 9 de "Verificar no `/test`").

## Gates

| gate | comando | resultado |
|------|---------|-----------|
| lint | `pnpm check` | `Checked 1332 files`, sem erro |
| typecheck | `pnpm turbo run typecheck --filter=app --filter=api --filter=@repo/sdk` | 3 de 3 com sucesso (2 do cache) |
| paridade i18n | `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes |

A suíte não rodou aqui; é do `/test`. Os números de teste do handoff não foram remedidos.

## Plano de commits

Ordem: `sdk` → `api` → `app` → `internationalization` → `docs` → `docs(specs)` → `docs(features)`.

1. `feat(sdk): add account activity list action`
   - `packages/sdk/src/types/account/account.ts`
   - `packages/sdk/src/actions/account/action.ts`
2. `refactor(api): extract raw list params from list query parsing`
   - `apps/api/(shared)/validation/pagination.schema.ts`
   - `apps/api/__tests__/paginationQuery.test.ts`
3. `feat(api): add GET /account/activity with opaque ids and cursor`
   - `apps/api/(shared)/lib/account-activity.ts`
   - `apps/api/(shared)/repositories/audit-event.repository.ts`
   - `apps/api/app/(routes)/account/activity/route.ts`
   - `apps/api/__tests__/accountActivity.test.ts`
   - `apps/api/__tests__/accountActivityRoute.test.ts`
   - `apps/api/__tests__/accountActivity.emulator.test.ts` (criado pelo `/test`)
   - `apps/api/__tests__/auditEventRepository.test.ts`
4. `feat(app): add account activity list hook`
   - `apps/app/shared/lib/queryKeys.ts`
   - `apps/app/shared/lib/pagination.ts`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListAccountActivity.tsx`
   - `apps/app/__tests__/useListAccountActivity.test.tsx`
5. `feat(app): show account activity in the security tab`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/accountActivityCopy.ts`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountActivityPanel.tsx`
   - `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecurityForm.tsx`
   - `apps/app/__tests__/accountActivityCopy.test.ts`
   - `apps/app/__tests__/accountActivityPanel.test.tsx`
   - `apps/app/__tests__/accountSecurityForm.test.tsx`
   - `apps/app/__tests__/accountSecurityFormRequests.test.tsx`
6. `feat(internationalization): add account activity copy`
   - `packages/internationalization/translations/apps/app/pages/common/account.ts`
7. `docs: describe account activity in ROPA and the audit index checklist`
   - `docs/ROPA.md`
   - `docs/PRE-PRODUCTION.md`
8. `docs(specs): close account-activity-history` (placeholder; conteúdo do `/spec --close`)
9. `docs(features): account-activity-history`
   - `docs/features/account-activity-history/` (varrido: sem senha, token nem e-mail real)

Atenção no commit 7: `docs/PRE-PRODUCTION.md` e `docs/ROPA.md` não aparecem modificados por outras features
neste working tree, mas confira `git diff` de cada um antes do `git add`.

Commits realizados: (preenchido pelo orquestrador)
