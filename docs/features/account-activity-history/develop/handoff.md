# Handoff do `/develop`: atividade da conta visível para a própria pessoa

Implementação do `analyze/plan.md` numa rodada autônoma do `/cycle`. As decisões D1 a D7 foram seguidas. Há
três desvios pequenos, todos listados em "Desvios", e nenhum muda contrato ou comportamento descrito no
plano.

Nenhum arquivo desta feature foi tocado por `organization-event-notifications`, `undo-delete` ou
`unsaved-changes-guard`. Conferido com `git status -s` antes das edições: `AccountSecurityForm.tsx`,
`audit-event.repository.ts`, `pagination.schema.ts`, `queryKeys.ts`, `pagination.ts` (app), `account.ts` (i18n e
SDK), `ROPA.md` e `PRE-PRODUCTION.md` não apareciam como modificados. Por isso não há hunk de outra feature a
registrar.

## Arquivos tocados (lista completa)

| camada | arquivo | estado |
|--------|---------|--------|
| `packages/sdk` | `packages/sdk/src/types/account/account.ts` | alterado (+13: `AccountActivityItemDTO` e import de `AuditAction`) |
| `packages/sdk` | `packages/sdk/src/actions/account/action.ts` | alterado (+20: `listActivity`) |
| `apps/api` | `apps/api/(shared)/lib/account-activity.ts` | novo |
| `apps/api` | `apps/api/(shared)/repositories/audit-event.repository.ts` | alterado (+30: `listPageForInvolvedUser`) |
| `apps/api` | `apps/api/(shared)/validation/pagination.schema.ts` | alterado (`parseListParams` extraído; `parseListQuery` passa a chamá-lo) |
| `apps/api` | `apps/api/app/(routes)/account/activity/route.ts` | novo |
| `apps/api` | `apps/api/__tests__/accountActivity.test.ts` | novo |
| `apps/api` | `apps/api/__tests__/accountActivityRoute.test.ts` | novo (inclui o caso de personificação) |
| `apps/api` | `apps/api/__tests__/auditEventRepository.test.ts` | alterado (fake compara `Date` por milissegundo no `==`; 4 casos novos) |
| `apps/api` | `apps/api/__tests__/paginationQuery.test.ts` | alterado (casos novos de `parseListParams`; os existentes intactos) |
| `apps/app` | `apps/app/shared/lib/queryKeys.ts` | alterado (+`account.activity`) |
| `apps/app` | `apps/app/shared/lib/pagination.ts` | alterado (+`ACCOUNT_ACTIVITY_PAGE_SIZE = 20`) |
| `apps/app` | `apps/app/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListAccountActivity.tsx` | novo |
| `apps/app` | `.../account/(components)/accountActivityCopy.ts` | novo |
| `apps/app` | `.../account/(components)/AccountActivityPanel.tsx` | novo |
| `apps/app` | `.../account/(components)/AccountSecurityForm.tsx` | alterado (+2: import e `<AccountActivityPanel />` no fim do ramo `!passwordOnly`) |
| `apps/app` | `apps/app/__tests__/useListAccountActivity.test.tsx` | novo |
| `apps/app` | `apps/app/__tests__/accountActivityCopy.test.ts` | novo |
| `apps/app` | `apps/app/__tests__/accountActivityPanel.test.tsx` | novo |
| `apps/app` | `apps/app/__tests__/accountSecurityForm.test.tsx` | alterado (mock do painel novo; presença com e sem `passwordOnly`) |
| `apps/app` | `apps/app/__tests__/accountSecurityFormRequests.test.tsx` | alterado (mock de `listActivity`; conta comum pede a primeira página, modo só senha não pede) |
| `packages/internationalization` | `packages/internationalization/translations/apps/app/pages/common/account.ts` | alterado (bloco `security.activity` nos 3 idiomas) |
| docs | `docs/ROPA.md` | alterado (§7, linha "Medidas de segurança") |
| docs | `docs/PRE-PRODUCTION.md` | alterado (§1.2: título e os dois primeiros parágrafos) |
| artefatos | `docs/features/account-activity-history/develop/handoff.md`, `STATE.md` | novo / alterado |

## Blueprint para arquivos

- **10.1 Contrato**: `AccountActivityItemDTO` (`id`, `action`, `actorRole`, `createdAt`) e
  `apiClient.account.listActivity(query?: PageQuery)`. Adição pura; o único consumidor é
  `useListAccountActivity`.
- **10.2 API**: `account-activity.ts` tem `activityRefOf`, `toAccountActivityItem`, `encodeActivityCursor` e
  `decodeActivityCursor`. O repositório ganhou `listPageForInvolvedUser`, que sem âncora chama `listPage`, e
  com âncora consulta `involvedUserIds array-contains` + `createdAt ==`, escolhe o documento cujo
  `activityRefOf` bate e passa o id real ao `listPage`. Sem match, lança `PaginationCursorError`. A rota usa
  `requireCommonPanelApi` e `ctx.subjectProfile.id`, e responde 400 `PAGINATION_CURSOR_INVALID`, 400
  `VALIDATION_FAILED` e 503 `PAGINATION_INDEX_MISSING` como no plano.
- **10.3 Front**: hook sobre `useAuthorizedInfiniteQuery` copiando `useListAuditEvents`; painel em
  `SettingsSection` com `Table variant="flush"`, `hasMore`/`onLoadMore`/`loadMoreLoading`, `onRefresh`,
  `locale.emptyText`, e `LoadErrorState` com "tentar de novo" no lugar da tabela quando há erro. Sem prefetch
  RSC (como o painel de sessões). O ícone `ShieldIcon` aparece só na linha de `impersonation.session`.
- **10.4 i18n**: `title`, `description`, `columns`, `empty`, `actions` (as 30 ações), `byOthers` (5),
  `byOthersFallback` e `unknownAction`. Nenhum `apiErrors` novo: os seis códigos que a rota devolve já existem
  nos 3 idiomas.
- **10.5 Docs**: `ROPA.md` §7 diz que o titular lê os próprios eventos por `GET /account/activity`, sem rótulo,
  uid ou id de terceiros. `PRE-PRODUCTION.md` §1.2 passa a citar o bloco "Atividade da conta" como segunda
  consulta que depende do índice e descreve o estado de erro dele.

## Pontos de atenção pedidos na rodada

**Entropia do hash (D4).** O id do evento de personificação é `imp_<uid do admin>_<uid do titular>_<início da
janela>` (`audit-recorder.ts:65`). O titular conhece o próprio uid e consegue derivar o início da janela a
partir de `createdAt` (arredondamento para baixo em 15 minutos). A única parte desconhecida é o uid Firebase
do admin, gerado pelo Firebase Auth com 28 caracteres alfanuméricos (por volta de 166 bits). Os scripts
`create-dev-admin.mjs` e `seed-emulator.mjs` usam `auth.createUser` sem uid fixo, então nem em dev o uid é
previsível. O ref publicado tem 128 bits (32 hex do sha256). Força bruta está fora de alcance.

O risco que sobra é de confirmação: quem já tiver uma lista de uids candidatos de admin consegue testar qual
deles gerou o ref. Procurei se algum endpoint do painel comum entrega uid de outra pessoa: `grep` por `uid` em
`packages/sdk/src/types` acha `UserWithAuthDTO.uid` (rotas admin e a própria conta),
`AccountDataExportDTO.subject.uid` (o próprio titular) e `AuditEventDTO.actorUid` (rota admin). `reference_id`
só aparece em `UserDTO`, devolvido para o próprio perfil. As `firestore.rules` negam leitura direta
(`allow read, write: if false`). Não achei caminho para o titular montar a lista de candidatos, então mantive o
sha256 sem segredo, como o plano decidiu. Se um fork passar a expor uid de admin a usuários comuns, a saída é
HMAC com uma chave do servidor; o plano descartou isso por exigir env nova (D4c).

**Extração de `parseListLimit`.** Desvio: a função extraída se chama `parseListParams` e devolve
`{ limit, cursor }` com o cursor cru, não só o limite. O motivo é preservar a precedência de erro atual:
`parseListQuery` valida `limit` e `cursor` (teto de 512) no mesmo `safeParse` e, quando os dois falham,
responde `PAGINATION_CURSOR_INVALID`. Separar o limite do cursor teria invertido isso para
`VALIDATION_FAILED`. Com `parseListParams`, o schema, o clamp e a precedência ficaram onde estavam, e
`parseListQuery` apenas decodifica o cursor depois. Prova: os 26 casos que já existiam em
`paginationQuery.test.ts` passam sem alteração, e `auditListQuery.test.ts`, `notificationsRoute.test.ts`,
`entitiesRouteList.test.ts` e `auditEventsRoute.test.ts` (as três rotas que usam `parseListQuery`) passam
(`pnpm --filter api exec vitest run` nesses arquivos: 8 arquivos, 140 testes verdes). Um caso novo fixa a
precedência no `parseListParams` (limite inválido + cursor longo → `PAGINATION_CURSOR_INVALID`).

**Caminho sem índice.** A rota devolve 503 `PAGINATION_INDEX_MISSING` quando o repositório lança o erro de
índice ausente, tanto na consulta da página quanto na da âncora (as duas estão dentro do mesmo `try`).
Instrumento: `accountActivityRoute.test.ts`, caso "answers 503 instead of 500 while the composite index is not
deployed". Outro erro qualquer continua subindo (caso "lets any other failure bubble up"). Na UI,
`accountActivityPanel.test.tsx` renderiza o painel com um `AxiosError` 503 carregando esse código e confere que
o `role="alert"` mostra o texto de `apiErrors.PAGINATION_INDEX_MISSING`, que a tabela some e que o botão
"tentar de novo" chama `refetch`.

## Desvios

1. `parseListParams` no lugar de `parseListLimit` (explicado acima).
2. Chave i18n `unknownAction` a mais. O plano usava `byOthersFallback` ("Outra pessoa fez uma alteração") como
   fallback geral; para uma ação do próprio titular que o build do app ainda não conhece, essa frase estaria
   errada. `activityPhrase` usa `unknownAction` ("Houve uma alteração na sua conta") nesse caso.
3. Os dois testes de rota do plano (`accountActivityRoute` e `accountActivityRouteImpersonation`) ficaram num
   arquivo só, com um `describe` para a personificação. Os mocks são os mesmos.

Também ajustei o fake de Firestore em `auditEventRepository.test.ts`: o operador `==` comparava `Date` por
referência, o que nunca casa. Agora compara milissegundos quando o valor é `Date`. Os 18 casos que já existiam
continuam verdes.

## Decisões em aberto

- Nenhuma bloqueante.
- A consulta da âncora usa igualdade em `createdAt`. Isso funciona porque todo escritor de `auditEvent` grava
  `createdAt` com `new Date()` (precisão de milissegundo): `BaseRepository.create` e `appendOnce`. Procurei
  `serverTimestamp`/`Timestamp.now` em `apps/api` e `packages` e não há ocorrência. Um escritor futuro que grave
  com precisão de microssegundo faria o "carregar mais" daquela linha responder 400.

## Validação

| gate | comando | resultado |
|------|---------|-----------|
| lint | `pnpm check` | `Checked 1332 files`, sem erro |
| typecheck + testes | `pnpm turbo run typecheck test --filter=api --filter=app --filter=@repo/sdk --filter=@repo/internationalization` | `Tasks: 16 successful, 16 total` |
| testes `api` | (mesmo comando) | 167 arquivos, 2565 testes verdes |
| testes `app` | (mesmo comando) | 184 arquivos, 1684 testes verdes |
| paridade i18n | `pnpm --filter @repo/internationalization test` | 7 arquivos, 67 testes verdes |
| testes `sdk` | (mesmo comando do turbo) | 6 arquivos, 35 testes verdes |

`test:emulator` não rodou: nada aqui depende do emulador, e o plano explica por que um teste de emulador não
provaria o índice.

Não subi a app nem a API para smoke. Os testes de rota e de componente cobriram o que eu precisava para
seguir, então nenhuma afirmação deste handoff vem de olhar a tela.

## Gate de design (`docs/DESIGN.md` §5)

1. **Específico**: superfície de leitura secundária, no fim da aba Segurança, com o mesmo peso do painel de
   sessões. A única marca própria é o ícone de escudo no acesso de suporte. Instrumento: leitura do código.
2. **Evidência**: passo de referência externa (ThinkUI/Uizze) pulado; o padrão veio do painel de sessões e da
   tela `/admin/audit` do próprio repo.
3. **Estados**: vazio, carregando (`aria-busy` na tabela), erro com retry e "carregar mais" estão cobertos em
   `accountActivityPanel.test.tsx` (7 testes). O excesso (frase longa em 375 px, muitas páginas) não foi
   renderizado: a verificar no `/test`.
4. **Conteúdo**: nenhuma string fixa no JSX; todo texto vem de `security.activity`, `components.table` e
   `apiErrors`. Instrumento: `pnpm check` e leitura.
5. **Hierarquia**: vence a frase do evento; a data fica em `text-muted-foreground`. Não confirmado com um
   estranho olhando a tela: a verificar no `/test`.
6. **Limites**: nada renderizado em browser. Light, dark, mobile e os 3 idiomas ficam para o `/test`.

## A verificar no `/test`

- Lista real no topo depois de uma ação: revogar uma sessão em outra aba e recarregar a aba Segurança deve
  mostrar "Você encerrou uma sessão" no topo.
- Personificação: admin personifica a conta de QA, abre a aba Segurança e vê a lista; a resposta de
  `/account/activity` no DevTools não pode conter e-mail nem uid do admin, nem `imp_` no `nextCursor`
  decodificado (`atob`).
- `?userId=<outro>` ignorado: `curl` com a sessão do usuário de QA deve devolver a lista do próprio usuário.
- Cursor adulterado: trocar um caractere do `cursor` na requisição deve devolver 400
  `PAGINATION_CURSOR_INVALID`, e o painel deve mostrar o estado de erro com "tentar de novo".
- "Carregar mais" com mais de 20 eventos, contra o emulador: confere que a segunda página começa logo depois da
  última linha da primeira, sem repetir. A consulta de âncora (`array-contains` + `createdAt ==`) nunca rodou
  contra Firestore de verdade; nos testes ela roda contra o fake do repositório.
- Admin em `/admin/account?tab=security` não mostra o bloco (o teste de componente prova o ramo `passwordOnly`,
  não a página admin montada).
- `LoadErrorState` dentro do `SettingsSection` usa `bg-transparent px-0 py-8 shadow-none` para não desenhar um
  cartão dentro do outro; conferir em light e dark.
- Frase longa e data com `whitespace-nowrap` em 375 px, nos 3 idiomas.
- 503 real sem índice publicado: 🔒 não observável no emulador, que serve a consulta sem índice.

## Lacunas de teste conhecidas

- Sem teste de emulador para `listPageForInvolvedUser`; a ordenação e o cursor reais ficam para o percurso do
  `/test` ou para um teste de emulador, se o revisor achar que vale.
- Sem teste da página admin montada provando a ausência do bloco.
